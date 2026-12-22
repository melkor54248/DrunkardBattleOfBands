import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { DRINK_DATA } from '../src/drink-data.js';
import { decodeRgba } from './png.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(resolve(root, path));
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const report = JSON.parse(read('public/assets/generated/savvas-tattoo-report.json'));

function raster(path) {
  const file = read(path), width = file.readUInt32BE(16), height = file.readUInt32BE(20);
  const type = file[25], channels = { 2: 3, 3: 1, 6: 4 }[type];
  assert.ok(channels); assert.equal(file[24], 8);
  let palette;
  const chunks = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at), name = file.toString('ascii', at + 4, at + 8);
    if (name === 'IDAT') chunks.push(file.subarray(at + 8, at + 8 + length));
    if (name === 'PLTE') palette = file.subarray(at + 8, at + 8 + length);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * channels, decoded = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < stride; x++) {
    const filter = raw[y * (stride + 1)], at = y * stride + x;
    const a = x >= channels ? decoded[at - channels] : 0, b = y ? decoded[at - stride] : 0;
    const c = y && x >= channels ? decoded[at - stride - channels] : 0, p = a + b - c;
    const da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
    const paeth = da <= db && da <= dc ? a : db <= dc ? b : c;
    assert.ok(filter <= 4);
    decoded[at] = (raw[y * (stride + 1) + x + 1] + [0, a, b, Math.floor((a + b) / 2), paeth][filter]) & 255;
  }
  const pixels = Buffer.alloc(width * height * 3);
  for (let pixel = 0; pixel < width * height; pixel++) {
    if (type === 3) palette.copy(pixels, pixel * 3, decoded[pixel] * 3, decoded[pixel] * 3 + 3);
    else decoded.copy(pixels, pixel * 3, pixel * channels, pixel * channels + 3);
  }
  return { width, height, pixels };
}

test('approved tattoo correction covers16 gameplay poses,2drink poses and all30 present-day comic surfaces within cap', () => {
  assert.equal(report.surfaces.length, 32);
  assert.equal(report.surfaces.filter(surface => surface.kind === 'intro').length, 6);
  assert.equal(report.surfaces.filter(surface => surface.kind === 'encore').length, 8);
  assert.equal(report.surfaces.filter(surface => surface.kind === 'leader-page').length, 16);
  assert.equal(report.cost.approvedCapUsd, 2.4);
  assert.equal(report.cost.attempts.length, 26);
  assert.equal(report.cost.reservedUsd, 2.08);
  assert.ok(report.cost.reservedUsd <= report.cost.approvedCapUsd);
  assert.equal(report.cost.actualBilledUsd, null);
  assert.equal(SPRITE_DATA.beard.frames.length, 16); assert.equal(DRINK_DATA.beard.frames.length, 2);
  for (const surface of report.surfaces) assert.equal(digest(read(surface.path)), surface.sha256);
});

test('comic processing changes only original skin inside reviewed Savvas arm regions; all other pixels stay exact', () => {
  for (const surface of report.surfaces.filter(entry => ['intro', 'encore', 'leader-page'].includes(entry.kind))) {
    const metadata = JSON.parse(read(surface.path.replace('.png', '.provenance.json')));
    const correction = metadata.tattooCorrection;
    assert.ok(correction.requestId);
    const baselinePath = resolve(dirname(resolve(root, surface.path)), correction.baselineFile);
    assert.equal(digest(readFileSync(baselinePath)), correction.baselineSha256);
    const before = raster(baselinePath), after = raster(surface.path);
    assert.equal(after.width, before.width); assert.equal(after.height, before.height);
    let changes = 0;
    for (let y = 0; y < after.height; y++) for (let x = 0; x < after.width; x++) {
      const at = (y * after.width + x) * 3;
      if (before.pixels.subarray(at, at + 3).equals(after.pixels.subarray(at, at + 3))) continue;
      changes++;
      const nx = x / after.width, ny = correction.normalizedPagePanel === null ? y / after.height :
        (correction.normalizedPagePanel + y / after.height) / 3;
      assert.ok(correction.regions.some(([l, t, r, b]) => nx > l && nx < r && ny > t && ny < b), `${surface.path}: escaped arm region`);
      const [r, g, b] = before.pixels.subarray(at, at + 3);
      assert.ok(r >= 90 && r - g >= 5 && r - b >= 15 && g - b >= 3, `${surface.path}: original non-skin changed`);
    }
    assert.equal(changes, correction.changedPixels);
    assert.ok(changes >= 5);
  }
});

test('other art stays exact except the documented later Sakis continuity repair with preserved baseline', () => {
  assert.ok(report.protectedAssets.length > 40);
  assert.equal(report.protectedAssets.filter(asset => /leaders\/.*-1\.png$/.test(asset.path)).length, 8);
  for (const asset of report.protectedAssets) {
    if (asset.path === 'public/assets/generated/plaid-sprites.png') {
      const repair = JSON.parse(read('public/assets/generated/plaid-sprites.provenance.json')).attackContinuityRepair;
      assert.equal(repair.baselineSha256, asset.sha256);
      assert.equal(digest(read(`public/assets/generated/${repair.baselineFile}`)), asset.sha256);
      assert.equal(digest(read(asset.path)), repair.sha256);
    } else assert.equal(digest(read(asset.path)), asset.sha256, asset.path);
  }
});

test('photographic arm crops and their provider URLs are not distributed with correction sources', () => {
  const folder = 'public/assets/generated/sources/savvas-tattoos';
  const files = readdirSync(resolve(root, folder));
  assert.ok(!files.some(name => /\.jpe?g$/i.test(name) || /(?:left|right)-(?:arm|forearm)-reference/.test(name)));
  for (const name of files.filter(name => name.endsWith('.json'))) {
    const text = read(`${folder}/${name}`).toString('utf8');
    assert.ok(!/savvas-(?:left|right)-(?:arm|forearm)-reference\.png/.test(text));
    assert.ok(!/agentSessionData|IMG_439[467]|data:image/.test(text));
  }
  const pilot = JSON.parse(read(`${folder}/savvas-tattoo-pose-pilot-v1.provenance.json`));
  assert.equal(pilot.input.image_urls.length, 1); assert.ok(pilot.privateReferences);
});

test('corrected Savvas sprite pivots and true alpha stay compatible with existing selection/combat and sip timing', () => {
  for (const data of [SPRITE_DATA.beard, DRINK_DATA.beard]) {
    const png = decodeRgba(resolve(root, data.url));
    assert.equal(png.width, (data.cellWidth ?? data.cell) * data.columns);
    assert.equal(png.height, data.cell * data.rows);
    for (const frame of data.frames) {
      assert.ok(Math.abs(frame.contentBox[3] - data.pivot[1]) <= 3);
      assert.ok(frame.contentBox[0] >= 4 && frame.contentBox[2] <= (data.cellWidth ?? data.cell) - 4);
    }
  }
  assert.deepEqual(SPRITE_DATA.beard.pivot, [160, 300]);
  assert.deepEqual(DRINK_DATA.beard.pivot, [12, 150]);
  assert.equal(DRINK_DATA.beard.drawScale, 220 / 140);
});
