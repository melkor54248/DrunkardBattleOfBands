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

test('supplied source is preserved only as an unmodified reference, with zero generation cost', () => {
  const source = decodeRgba(resolve(brandingAssets, branding.source.file));
  assert.equal(brandingHash(source.file), branding.source.sha256);
  assert.equal(branding.source.sha256, '97b619479f487c9e27a70936f669c59c8756991016fbcb715a5714299301fd54');
  assert.equal(branding.generationCostUsd, 0);
});

test('wordmark keeps original letter colors while removing the background and tagline', () => {
  const source = decodeRgba(resolve(brandingAssets, branding.source.file));
  const logo = decodeRgba(resolve(brandingAssets, branding.logo.file));
  const crop = branding.logo.crop;
  assert.equal(brandingHash(logo.file), branding.logo.sha256);
  assert.deepEqual([logo.width, logo.height], [464, 124]);
  let visible = 0, transparent = 0;
  for (let y = 0; y < logo.height; y++) for (let x = 0; x < logo.width; x++) {
    const index = (y * logo.width + x) * 4;
    if (logo.pixels[index + 3]) {
      visible++;
      const original = ((crop.y + y) * source.width + crop.x + x) * 4;
      assert.deepEqual(logo.pixels.subarray(index, index + 3), source.pixels.subarray(original, original + 3));
    } else {
      transparent++;
      assert.deepEqual([...logo.pixels.subarray(index, index + 4)], [0, 0, 0, 0]);
    }
    if (y >= 120 && x > 40 && x < 450) assert.equal(logo.pixels[index + 3], 0);
  }
  assert.ok(visible > 10000 && transparent > visible);
});

test('original band-photo composition remains, replacing only the header/title lettering', () => {
  const html = readFileSync(resolve(brandingRoot, 'index.html'), 'utf8');
  const css = readFileSync(resolve(brandingRoot, 'src/style.css'), 'utf8');
  const builder = readFileSync(resolve(brandingRoot, 'tools/build.js'), 'utf8');
  assert.match(html, /class="photo-wall"/);
  assert.match(html, /THE REAL BAND/);
  assert.match(html, /class="logo-title"[^>]+aria-label="Drunkard"><img[^>]+drunkard-logo\.png/);
  assert.equal((html.match(/src="\.\/public\/assets\/drunkard-logo\.png"/g) || []).length, 2);
  assert.doesNotMatch(html, /drunkard-cover|menu-art|INHALE THE INFERNO/i);
  assert.match(css, /\.photo-wall[^}]+drunkard-band\.jpg/);
  assert.ok(builder.includes("['drunkard-logo.png', 'image/png']"));
  assert.ok(!builder.includes('drunkard-logo-source.png'));
});
