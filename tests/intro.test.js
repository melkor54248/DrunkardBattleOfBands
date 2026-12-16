import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTRO_PANELS, introNavigation } from '../src/intro.js';
import { ENCORE_CHAPTERS } from '../src/encores.js';

const introProject = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readIntroJson = (path) => JSON.parse(readFileSync(resolve(introProject, path), 'utf8'));

test('six ordered, uniquely identified panels tell the rejection-to-home-turf story with editable short dialogue', () => {
  assert.deepEqual(INTRO_PANELS.map((panel) => panel.id), [
    'silence', 'not-trending', 'last-straw', 'the-plan', 'their-home-turf', 'first-stage'
  ]);
  assert.equal(new Set(INTRO_PANELS.map((panel) => panel.url)).size, 6);
  const speakers = new Set(['Orestis', 'Sakis', 'Savvas', 'John', 'Manager']);
  for (const panel of INTRO_PANELS) {
    for (const field of ['id', 'location', 'title', 'caption', 'alt', 'url']) assert.ok(panel[field].trim(), `${panel.id}/${field}`);
    assert.ok(panel.lines.length > 0 && panel.lines.length <= 2);
    for (const line of panel.lines) {
      assert.ok(speakers.has(line.speaker));
      assert.ok(line.text.length > 0 && line.text.length < 110, 'Speech stays readable on phones.');
      assert.ok(!/[<>]/.test(line.text));
    }
  }
  assert.match(INTRO_PANELS[1].lines[0].text, /metal.*trendy/i);
  for (const genre of ['Disco', 'Synth-pop', 'EDM', 'Greek pop']) assert.ok(INTRO_PANELS[3].caption.includes(genre));
  assert.match(INTRO_PANELS[3].lines[0].text, /own turf/);
  assert.match(INTRO_PANELS.at(-1).location, /DISCO INFERNO/);
});

test('comic navigation visits every panel, clamps Back and completes only at the end or on Skip', () => {
  assert.deepEqual(introNavigation(0, 'back'), { index: 0, complete: false });
  let index = 0;
  for (let i = 1; i < INTRO_PANELS.length; i++) {
    const result = introNavigation(index, 'next');
    assert.deepEqual(result, { index: i, complete: false });
    index = result.index;
    assert.deepEqual(introNavigation(index, 'back'), { index: i - 1, complete: false });
  }
  assert.deepEqual(introNavigation(index, 'next'), { index, complete: true });
  for (let i = 0; i < INTRO_PANELS.length; i++) assert.deepEqual(introNavigation(i, 'skip'), { index: i, complete: true });
});

test('invalid comic state or commands fail explicitly without touching gameplay', () => {
  for (const index of [-1, 6, NaN, 1.5, '0', undefined]) assert.throws(() => introNavigation(index, 'next'), RangeError);
  for (const action of ['', 'jump', undefined]) assert.throws(() => introNavigation(0, action), /Unknown intro action/);
});

for (const { family, panels, downloadMiB, decodedMiB } of [
  { family: 'intro', panels: INTRO_PANELS, downloadMiB: 12, decodedMiB: 32 },
  { family: 'encore', panels: ENCORE_CHAPTERS.flatMap((chapter) => chapter.panels), downloadMiB: 16, decodedMiB: 40 },
]) test(`${family} PNGs are full-bleed landscapes with acceptance, original provider provenance and bounded payload`, () => {
  const manifest = readIntroJson('generated-assets.json');
  const accepted = manifest.assets.filter((asset) => asset.family === family);
  assert.equal(accepted.length, panels.length);
  let encoded = 0, decoded = 0;
  const hashes = new Set();
  for (const panel of panels) {
    const asset = accepted.find((entry) => entry.id === `${family}-${panel.id}`);
    assert.ok(asset);
    assert.equal(panel.url, `./${asset.path}`);
    assert.equal(asset.background_policy, 'full-bleed');
    assert.equal(asset.integration.physics_role, 'decorative');
    assert.deepEqual(asset.integration.display_size, { width: 1280, height: 720 });
    const png = readFileSync(resolve(introProject, asset.path));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    assert.deepEqual(asset.source_size, { width, height });
    assert.ok(width >= 960 && width <= 2048);
    assert.ok(Math.abs(width / height - 16 / 9) < 0.02);
    assert.equal(png[24], 8);
    assert.ok([2, 6].includes(png[25]), 'Use a normal RGB/RGBA PNG, not a palette matte.');
    assert.equal(png[28], 0);
    const idat = [];
    for (let offset = 8; offset < png.length;) {
      const length = png.readUInt32BE(offset);
      if (png.toString('ascii', offset + 4, offset + 8) === 'IDAT') idat.push(png.subarray(offset + 8, offset + 8 + length));
      offset += length + 12;
    }
    const channels = png[25] === 6 ? 4 : 3;
    const raw = inflateSync(Buffer.concat(idat));
    assert.equal(raw.length, (width * channels + 1) * height, 'The entire image must decode.');
    for (let y = 0; y < height; y++) assert.ok(raw[y * (width * channels + 1)] <= 4);
    const hash = createHash('sha256').update(png).digest('hex');
    assert.equal(hash, asset.sha256);
    hashes.add(hash);
    const provenance = readIntroJson(asset.provenance);
    assert.equal(provenance.provider, 'fal');
    assert.equal(provenance.quality, 'balanced');
    assert.ok(provenance.requestId && provenance.generatedAt && Number.isInteger(provenance.seed));
    assert.equal(provenance.input.aspect_ratio, '16:9');
    assert.ok(provenance.input.image_urls.length > 0);
    assert.ok(provenance.files.includes(asset.path.split('/').at(-1)));
    assert.equal(provenance.sha256, hash);
    const sourcePath = resolve(dirname(resolve(introProject, asset.provenance)), provenance.sourceFile);
    assert.equal(provenance.sourceSha256, createHash('sha256').update(readFileSync(sourcePath)).digest('hex'));
    assert.deepEqual(provenance.processing.crop, null);
    assert.ok(asset.review.notes && asset.review.status === 'accepted');
    encoded += png.length;
    decoded += width * height * 4;
  }
  assert.equal(hashes.size, panels.length);
  assert.ok(encoded <= downloadMiB * 1024 * 1024, `Comic download budget: ${downloadMiB} MiB.`);
  assert.ok(decoded <= decodedMiB * 1024 * 1024, `Comic decoded budget: ${decodedMiB} MiB.`);
});
