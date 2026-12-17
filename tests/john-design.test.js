import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEROES } from '../src/config.js';
import { SPRITE_DATA } from '../src/sprite-data.js';

const johnProject = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJohnJson = (file) => JSON.parse(readFileSync(resolve(johnProject, file), 'utf8'));
const johnDigest = (file) => createHash('sha256').update(readFileSync(resolve(johnProject, file))).digest('hex');
const johnContractPath = 'public/assets/generated/john-design.json';

test('John uses the exact approved concept without changing his mechanics or publishing reference photo bytes', () => {
  const design = readJohnJson(johnContractPath);
  assert.equal(design.designId, 'john-fuller-build-v2');
  assert.equal(johnDigest(design.concept), design.conceptSha256);
  const hero = HEROES.find((entry) => entry.id === design.heroId);
  assert.deepEqual({ maxHp: hero.maxHp, speed: hero.speed, power: hero.power }, design.mechanics);
  assert.match(hero.look, /Stocky build/);
  const receipt = readJohnJson(design.concept.replace('.png', '.provenance.json'));
  assert.equal(receipt.sha256, design.conceptSha256);
  assert.ok(receipt.requestId && receipt.redactedReferences.length === 1);
  assert.ok(receipt.input.image_urls.every((url) => !url.startsWith('data:')));
  const nativeReceipt = readJohnJson('public/assets/generated/sources/john-photo-build-v2.provenance.json');
  assert.ok(nativeReceipt.input.image_urls.every((url) => !url.startsWith('data:')));
  assert.equal(johnDigest('public/assets/generated/sources/john-photo-build-v2.png'), design.conceptSha256);
});

test('all16 John animation poses and all14 comic panels reference one approved physique design', () => {
  const design = readJohnJson(johnContractPath);
  const manifest = readJohnJson('generated-assets.json');
  const affected = manifest.assets.filter((asset) => asset.id === 'bandana-sprites' || ['intro', 'encore'].includes(asset.family));
  assert.equal(affected.length, 15);
  assert.equal(SPRITE_DATA.bandana.frames.length, 16);
  for (const asset of affected) {
    const expected = { id: design.designId, conceptSha256: design.conceptSha256 };
    assert.deepEqual(asset.characterDesign, expected);
    const receipt = readJohnJson(asset.provenance);
    assert.deepEqual(receipt.characterDesign, expected);
    assert.ok(receipt.input.image_urls.includes(design.approvedConceptUrl), `${asset.id}: old physique source is still selected.`);
    assert.equal(receipt.sha256, johnDigest(asset.path));
  }
});

test('other heroes, villains, guests and real band photograph remain byte-identical', () => {
  const design = readJohnJson(johnContractPath);
  assert.equal(design.preservedAssets.length, 37);
  for (const file of design.preservedAssets) assert.equal(johnDigest(file.path), file.sha256, file.path);
});
