import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeRgba } from './png.js';

const brandingRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const brandingAssets = resolve(brandingRoot, 'public/assets');
const branding = JSON.parse(readFileSync(resolve(brandingAssets, 'drunkard-branding.json'), 'utf8'));
const brandingHash = (bytes) => createHash('sha256').update(bytes).digest('hex');

test('supplied Drunkard cover remains the exact original file with bounded dimensions and no generation cost', () => {
  const image = decodeRgba(resolve(brandingAssets, branding.cover.file));
  assert.equal(brandingHash(image.file), branding.cover.sha256);
  assert.equal(branding.cover.sha256, '97b619479f487c9e27a70936f669c59c8756991016fbcb715a5714299301fd54');
  assert.deepEqual([image.width, image.height], [768, 768]);
  assert.equal(branding.generationCostUsd, 0);
  assert.ok(image.file.length < 2 * 1024 * 1024);
});

test('header wordmark is an exact-pixel crop, not a redrawn, stretched or recolored substitute', () => {
  const original = decodeRgba(resolve(brandingAssets, branding.cover.file));
  const logo = decodeRgba(resolve(brandingAssets, branding.logo.file));
  const { x, y, width, height } = branding.logo.crop;
  assert.equal(brandingHash(logo.file), branding.logo.sha256);
  assert.deepEqual([logo.width, logo.height], [width, height]);
  for (let row = 0; row < height; row++) {
    const sourceStart = ((y + row) * original.width + x) * 4;
    assert.deepEqual(logo.pixels.subarray(row * width * 4, (row + 1) * width * 4),
      original.pixels.subarray(sourceStart, sourceStart + width * 4));
  }
});

test('menu/header wire supplied artwork accessibly while retaining every native entry point and offline asset type', () => {
  const html = readFileSync(resolve(brandingRoot, 'index.html'), 'utf8');
  const builder = readFileSync(resolve(brandingRoot, 'tools/build.js'), 'utf8');
  assert.match(html, /id="home-link"[^>]+aria-label="Drunkard main menu"><img[^>]+drunkard-logo\.png/);
  assert.match(html, /class="menu-art"[^>]+drunkard-cover\.png[^>]+alt="[^"]+"/);
  assert.match(html, /id="menu-screen"[^>]+aria-labelledby="menu-title"/);
  assert.match(html, /id="menu-title"[\s\S]*?DRUNKARD[\s\S]*?BATTLE OF/);
  assert.match(html, /id="play-button"/);
  for (const screen of ['help', 'controls', 'settings', 'credits']) assert.match(html, new RegExp(`data-open="${screen}"`));
  for (const name of ['drunkard-cover.png', 'drunkard-logo.png']) {
    assert.ok(builder.includes(`['${name}', 'image/png']`));
  }
  assert.ok(builder.includes("['drunkard-band.jpg', 'image/jpeg']"));
});
