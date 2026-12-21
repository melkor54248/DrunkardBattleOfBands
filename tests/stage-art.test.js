import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STAGE_ART_DATA } from '../src/stage-art-data.js';
import { StageArt, STAGE_ART_BYTES, CASE_BREAK_FRAMES, stageCaseFrame, stageSpeakerFrame, caseDebrisAt, speakerMotion } from '../src/stage-art.js';
import { decodeRgba } from './png.js';
import { createGame } from '../src/simulation.js';
import { syncStage, strikeStageProps } from '../src/stage.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { DRINK_DATA } from '../src/drink-data.js';
import { ASSIST_DATA } from '../src/assist-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { villainIdsForGenre } from '../src/sprites.js';
import { ARENAS } from '../src/config.js';

test('pilot atlases have real alpha, clean cell borders, distinct frames, source provenance and bounded payload', () => {
  const manifest = JSON.parse(readFileSync(new URL('../generated-assets.json', import.meta.url)));
  let encoded = 0, decoded = 0;
  for (const [id, data] of Object.entries(STAGE_ART_DATA)) {
    const url = new URL(`../${data.url}`, import.meta.url);
    const png = decodeRgba(url);
    const provenance = JSON.parse(readFileSync(new URL(url.href.replace('.png', '.provenance.json'))));
    assert.equal(png.width, 512); assert.equal(png.height, 512);
    assert.equal(data.cell, 128); assert.deepEqual(data.pivot, [64, 122]);
    assert.ok(provenance.requestId);
    const source = readFileSync(new URL(`../public/assets/generated/stage/${provenance.sourceFile}`, import.meta.url));
    assert.equal(createHash('sha256').update(source).digest('hex'), provenance.sourceSha256);
    assert.equal(createHash('sha256').update(png.file).digest('hex'), provenance.sha256);
    assert.equal(manifest.assets.find(asset => asset.id === `stage-${id}`).sha256, provenance.sha256);
    const hashes = [];
    for (let frame = 0; frame < 16; frame++) {
      let occupied = 0, bottom = 0;
      const pixels = Buffer.alloc(128 * 128 * 4);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const index = ((Math.floor(frame / 4) * 128 + y) * 512 + frame % 4 * 128 + x) * 4;
        const [r, g, b, alpha] = png.pixels.subarray(index, index + 4);
        png.pixels.copy(pixels, (y * 128 + x) * 4, index, index + 4);
        if (x === 0 || y === 0 || x === 127 || y === 127) assert.equal(alpha, 0, `${id}/${frame}: clipped cell`);
        if (alpha > 32) {
          occupied++; bottom = Math.max(bottom, y);
          assert.ok(!(r - g > 55 && b - g > 55), `${id}/${frame}: magenta spill`);
        }
      }
      assert.ok(occupied > 250, `${id}/${frame}: empty frame`);
      assert.ok(Math.abs(bottom - data.pivot[1]) <= 2, `${id}/${frame}: ground alignment`);
      hashes.push(createHash('sha256').update(pixels).digest('hex'));
    }
    assert.ok(new Set(hashes).size >= 12);
    encoded += png.file.length; decoded += png.pixels.length;
  }
  assert.ok(encoded <= 1024 * 1024); assert.equal(decoded, STAGE_ART_BYTES);
  const report = JSON.parse(readFileSync(new URL('../public/assets/generated/stage/authoring-report.json', import.meta.url)));
  assert.equal(report.cost.approvedCapUsd, 1);
  assert.equal(report.cost.attempts.length, 3);
  assert.equal(report.cost.reservedUsd, 0.24);
  assert.equal(report.cost.actualBilledUsd, null);
});

test('case art follows actual damage/break times and holds a stable base while separated parts move', () => {
  const game = createGame(); game.wave = 4; syncStage(game);
  const prop = game.stage.props[0];
  assert.equal(stageCaseFrame(prop, 0), 0);
  game.time = 1;
  strikeStageProps(game, game.player, 16, entry => entry === prop, () => {});
  assert.equal(stageCaseFrame(prop, 1), 1); assert.equal(prop.hitAt, 1);
  strikeStageProps(game, game.player, 10, entry => entry === prop, () => {});
  assert.equal(stageCaseFrame(prop, 1), 2);
  game.time = 2;
  strikeStageProps(game, game.player, 16, entry => entry === prop, () => {});
  assert.equal(prop.brokenAt, 2); assert.equal(stageCaseFrame(prop, 2), 3);
  assert.deepEqual([stageCaseFrame(prop, 2), stageCaseFrame(prop, 2.2), stageCaseFrame(prop, 3)], CASE_BREAK_FRAMES);
  assert.equal(stageCaseFrame(prop, 20), 15);
  assert.equal(stageCaseFrame(prop, 2, true), 15);
  prop.brokenAt = null;
  assert.equal(stageCaseFrame(prop, 20), 15);
});

test('eight independent fragments follow continuous deterministic arcs, rotate, bounce and finish without resizing', () => {
  const prop = { hp: 0, brokenAt: 1, hitFacing: 1, x: 560, y: 450 };
  const initial = JSON.stringify(prop);
  assert.deepEqual(caseDebrisAt(prop, 1.02), []);
  const start = caseDebrisAt(prop, 1.06), later = caseDebrisAt(prop, 1.3);
  assert.equal(start.length, 8); assert.equal(later.length, 8);
  assert.ok(later[0].y < start[0].y); assert.notEqual(later[0].rotation, start[0].rotation);
  assert.deepEqual(start.map(part => part.width), later.map(part => part.width));
  assert.deepEqual(caseDebrisAt(prop, 1.3), later);
  const mirrored = caseDebrisAt({ ...prop, hitFacing: -1 }, 1.3);
  for (let index = 0; index < later.length; index++) {
    assert.ok(Math.abs((later[index].x + mirrored[index].x) / 2 - prop.x) < 1e-9);
    assert.equal(later[index].y, mirrored[index].y);
  }
  for (let frame = 8; frame < 106; frame++) {
    const time = 1 + frame / 120;
    const a = caseDebrisAt(prop, time), b = caseDebrisAt(prop, time + 1 / 120);
    for (let index = 0; index < a.length && index < b.length; index++) {
      assert.ok(Math.hypot(a[index].x - b[index].x, a[index].y - b[index].y) < 5);
      assert.ok(a[index].y <= prop.y - 3 + 1e-9);
      assert.ok(a[index].opacity >= 0 && a[index].opacity <= 1);
    }
  }
  assert.deepEqual(caseDebrisAt(prop, 3), []);
  assert.deepEqual(caseDebrisAt(prop, 1.3, true), []);
  assert.deepEqual(caseDebrisAt({ ...prop, hp: 1 }, 1.3), []);
  assert.equal(JSON.stringify(prop), initial);
});

test('speaker buildup and discharge use actual phase clocks; Reduced Motion retains distinct static states', () => {
  assert.equal(stageSpeakerFrame({ phase: 'warning', left: 1.2 }, 20), 4);
  assert.equal(stageSpeakerFrame({ phase: 'warning', left: 0.01 }, 20), 7);
  assert.equal(stageSpeakerFrame({ phase: 'active', left: 0.25 }, 20), 8);
  assert.equal(stageSpeakerFrame({ phase: 'active', left: 0.01 }, 20), 11);
  assert.equal(stageSpeakerFrame({ phase: 'cooldown', left: 3 }, 20), 12);
  assert.equal(stageSpeakerFrame({ phase: 'warning', left: 1.2 }, 20, true), 7);
  assert.equal(stageSpeakerFrame({ phase: 'active', left: 0.25 }, 20, true), 8);
  assert.equal(stageSpeakerFrame({ phase: 'cooldown', left: 3 }, 20, true), 0);
  assert.throws(() => stageSpeakerFrame({ phase: 'bad' }, 0), /Unknown/);
  const hazard = { phase: 'active', left: 0.2 };
  const samples = Array.from({ length: 60 }, (_, frame) => speakerMotion(hazard, frame / 240).excursion);
  assert.ok(Math.max(...samples) > 0.15 && Math.min(...samples) < -0.15);
  assert.deepEqual(speakerMotion(hazard, 0.1, true), { excursion: 0, lamp: 1 });
});

test('art loading fails explicitly; presentation uses defined source cells, pivot and depth-sorted speaker', async () => {
  const failing = new StageArt(() => ({ set src(value) { if (value) queueMicrotask(() => this.onerror()); } }));
  await assert.rejects(failing.load(), /Cannot load generated artwork/);
  const images = [];
  const art = new StageArt(() => {
    const image = { naturalWidth: 512, naturalHeight: 512, set src(value) { if (value) queueMicrotask(() => this.onload()); } };
    images.push(image); return image;
  });

  await art.load();
  const calls = [], ctx = { drawImage: (...args) => calls.push(args), globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, ellipse() {}, fill() {}, translate() {}, rotate() {}, clip() {} };
  art.drawCase(ctx, { hp: 40, hitAt: null, brokenAt: null, x: 560, y: 450 }, 0, false);
  assert.deepEqual(calls[0].slice(1), [0, 0, 128, 128, 512, 358.5, 96, 96]);
  assert.throws(() => art.draw(ctx, 'speaker', 16, 0, 0, 144), /Invalid/);
  assert.throws(() => art.draw(ctx, 'bad', 0, 0, 0, 144), /Unknown/);
  calls.length = 0;
  art.drawSpeaker(ctx, { phase: 'active', left: 0.2, x: 800, y: 525 }, 0.1, false);
  assert.deepEqual(calls[0].slice(1, 5), [0, 0, 128, 128], 'Cabinet must always use the same fixed image');
  assert.equal(calls.length, 2, 'Cone moves as a separate clipped image layer');
  const renderer = readFileSync(new URL('../src/renderer.js', import.meta.url), 'utf8');
  assert.ok(renderer.includes('...stageSpeakers'));
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('new StageArt'));
  assert.ok(main.includes('if (area === 1)'));
  assert.ok(main.includes('campaignStageArt.release()'));
  assert.ok(main.includes('queuedGuestIntent'));
  assert.ok(main.includes('loadAssistSprites(`ally-${ASSISTS[guestIntent.index].id}`)'));
});

test('all solo/co-op rooms and arbitrary rival-bank overlaps respect64MiB with campaign art residency', () => {
  const bytes = data => (data.cellWidth ?? data.cell) * data.columns * data.cell * data.rows * 4;
  const fixed = [...Object.values(SPRITE_DATA), ...Object.values(DRINK_DATA)].reduce((sum, data) => sum + bytes(data), 0);
  const guests = Object.values(ASSIST_DATA);
  const rooms = ARENAS.flatMap(arena => [0, 1, 2].map(area => ({ area, ids: villainIdsForGenre(arena.genre, area) })));
  for (const room of rooms) {
    const rivals = room.ids.reduce((sum, id) => sum + bytes(VILLAIN_DATA[id]), 0);
    for (const guest of guests) assert.ok(fixed + rivals + bytes(guest) + (room.area === 1 ? STAGE_ART_BYTES : 0) <= 64 * 1024 * 1024);
    for (const other of rooms) {
      const overlap = [...new Set([...room.ids, ...other.ids])].reduce((sum, id) => sum + bytes(VILLAIN_DATA[id]), 0);
      assert.ok(fixed + overlap <= 64 * 1024 * 1024, 'Guests and stage art must release before rival-bank swaps');
    }
  }
});

test('stage art cancellation drops pending/ready images and permits an explicit clean retry', async () => {
  const pending = [];
  const art = new StageArt(() => ({
    naturalWidth: 512, naturalHeight: 512,
    set src(value) { this.url = value; if (value) pending.push(this); },
    get src() { return this.url; },
  }));
  const controller = new AbortController();
  const loading = art.load(controller.signal);
  const failed = assert.rejects(loading, /cancelled/);
  const old = [...pending];
  controller.abort(new Error('cancelled')); art.release(); await failed;
  assert.ok(old.every(image => image.src === '' && image.onload === null));
  const retry = art.load();
  pending.slice(old.length).forEach(image => image.onload());
  await retry;
  const ready = [...art.bank.images.values()];
  art.release();
  assert.ok(ready.every(image => image.src === '')); assert.equal(art.bank.images.size, 0);
});
