import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SPRITE_DATA } from '../src/sprite-data.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
if (!options['--ffmpeg'] || !options['--out']) throw new Error('Provide --ffmpeg and --out; --apply yes imports the reviewed correction.');
const ffmpeg = (args, input) => {
  const result = spawnSync(options['--ffmpeg'], ['-hide_banner', '-nostdin', '-v', 'error', ...args],
    { input, maxBuffer: 32 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
  return result.stdout;
};
const decode = path => ffmpeg(['-i', path, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1']);
const resize = (pixels, width, height, outWidth, outHeight) => ffmpeg(['-f', 'rawvideo', '-pixel_format', 'rgba',
  '-video_size', `${width}x${height}`, '-i', 'pipe:0', '-vf', `scale=${outWidth}:${outHeight}:flags=lanczos`,
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1'], pixels);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const target = resolve(root, 'public/assets/generated/plaid-sprites.png');
const baselinePath = resolve(root, 'public/assets/generated/sources/sakis-attacks-before.png');
const original = decode(existsSync(baselinePath) ? baselinePath : target);
const sourcePath = resolve(root, 'public/assets/generated/sources/plaid-atlas-v2.png');
const source = decode(sourcePath), output = Buffer.from(original);
const data = structuredClone(SPRITE_DATA.plaid), repairedFrames = [8, 10, 11], records = [];
const atlasCell = (pixels, frame, cell, width) => {
  const result = Buffer.alloc(cell * cell * 4);
  for (let y = 0; y < cell; y++) {
    const from = ((Math.floor(frame / 4) * cell + y) * width + frame % 4 * cell) * 4;
    pixels.copy(result, y * cell * 4, from, from + cell * 4);
  }
  return result;
};
const neutral = atlasCell(original, 0, 320, 1280);
const alpha = (pixels, x, y, width = 320, height = 320) =>
  x < 0 || y < 0 || x >= width || y >= height ? 0 : pixels[(y * width + x) * 4 + 3];
function composite(destination, pixel, at) {
  const coverage = pixel[3] / 255, previous = destination[at + 3] / 255, total = coverage + previous * (1 - coverage);
  if (!total) return;
  for (let channel = 0; channel < 3; channel++) {
    destination[at + channel] = Math.round((pixel[channel] * coverage +
      destination[at + channel] * previous * (1 - coverage)) / total);
  }
  destination[at + 3] = Math.round(total * 255);
}
for (const frame of repairedFrames) {
  const cell = atlasCell(source, frame, 256, 1024), old = atlasCell(original, frame, 320, 1280);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const at = (y * 256 + x) * 4;
    const [r, g, b] = cell.subarray(at, at + 3);
    if (r - g > 28 && b - g > 28 || x < 3 || x > 252 || y < 3 || y > 253) cell.fill(0, at, at + 4);
  }
  const size = Math.round(256 * data.scale), scaled = resize(cell, 256, 256, size, size);
  let best = { error: Infinity, x: 0, y: 0 };
  // Register the original pose against the untouched head/torso above the old splice.
  for (let dy = 45; dy <= 70; dy++) for (let dx = 25; dx <= 55; dx++) {
    let error = 0;
    for (let y = 65; y < 195; y += 2) for (let x = 70; x < 280; x += 2) {
      error += Math.abs(alpha(old, x, y) - alpha(scaled, x - dx, y - dy, size, size));
    }
    if (error < best.error) best = { error, x: dx, y: dy };
  }
  const posed = Buffer.alloc(320 * 320 * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const tx = x + best.x, ty = y + best.y;
    if (tx >= 0 && tx < 320 && ty >= 0 && ty < 320) {
      scaled.copy(posed, (ty * 320 + tx) * 4, (y * size + x) * 4, (y * size + x + 1) * 4);
    }
  }
  const scanY = best.y + Math.floor(size * 0.975);
  const runs = [];
  let start = null;
  for (let x = 30; x <= 289; x++) {
    if (alpha(posed, x, scanY) > 32 && start === null) start = x;
    if (start !== null && (alpha(posed, x, scanY) <= 32 || x === 289)) {
      if (x - start >= 5) runs.push([start, x]);
      start = null;
    }
  }
  if (runs.length !== 2) throw new Error(`Cannot locate two authored ankles in frame${frame}`);
  const repaired = Buffer.alloc(old.length);
  // Existing complete boots supply only the missing source-edge footwear, not the waist or legs.
  for (const [index, run] of runs.entries()) {
    const donor = index === 0 ? [102, 274, 128, 301] : [201, 274, 234, 301];
    const [l, t, r, b] = donor, cropped = Buffer.alloc((r - l) * (b - t) * 4);
    for (let y = t; y < b; y++) neutral.copy(cropped, (y - t) * (r - l) * 4,
      (y * 320 + l) * 4, (y * 320 + r) * 4);
    const bootWidth = Math.max(run[1] - run[0] + 8, index === 0 ? 21 : 26), bootHeight = 24;
    const boot = resize(cropped, r - l, b - t, bootWidth, bootHeight);
    const x0 = Math.round((run[0] + run[1] - bootWidth) / 2) + (index ? 5 : 0), y0 = 301 - bootHeight;
    for (let y = 0; y < bootHeight; y++) for (let x = 0; x < bootWidth; x++) {
      boot.copy(repaired, ((y + y0) * 320 + x + x0) * 4,
        (y * bootWidth + x) * 4, (y * bootWidth + x + 1) * 4);
    }
  }
  const from = 204, to = 287, posedBottom = best.y + Math.floor(size * 254 / 256);
  for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) {
    if (y < 192) {
      old.copy(repaired, (y * 320 + x) * 4, (y * 320 + x) * 4, (y * 320 + x + 1) * 4);
      continue;
    }
    if (y > to) continue;
    const sy = y <= from ? y : Math.min(posedBottom - 1, Math.round(from + (y - from) / (to - from) * (posedBottom - from)));
    const at = (y * 320 + x) * 4, originalAt = (sy * 320 + x) * 4;
    if (y < from) {
      const mix = (y - 192) / (from - 192), blended = Buffer.alloc(4);
      const oldA = old[at + 3] / 255 * (1 - mix), newA = posed[originalAt + 3] / 255 * mix;
      const total = oldA + newA;
      if (total) {
        for (let c = 0; c < 3; c++) blended[c] = Math.round((old[at + c] * oldA + posed[originalAt + c] * newA) / total);
        blended[3] = Math.round(total * 255);
      }
      composite(repaired, blended, at);
    } else composite(repaired, posed.subarray(originalAt, originalAt + 4), at);
  }
  let left = 320, top = 320, right = 0, bottom = 0;
  for (let y = 0; y < 320; y++) for (let x = 0; x < 320; x++) if (alpha(repaired, x, y) > 32) {
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
  }
  data.frames[frame].contentBox = [left, top, right, bottom];
  for (let y = 0; y < 320; y++) repaired.copy(output,
    ((Math.floor(frame / 4) * 320 + y) * 1280 + frame % 4 * 320) * 4, y * 320 * 4, (y + 1) * 320 * 4);
  records.push({ frame, registration: best, ankleRuns: runs, contentBox: data.frames[frame].contentBox });
}
const destination = resolve(options['--out']);
mkdirSync(dirname(destination), { recursive: true });
ffmpeg(['-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', '1280x1280', '-i', 'pipe:0',
  '-compression_level', '9', '-pred', 'mixed', '-pix_fmt', 'rgba', '-frames:v', '1', '-y', destination], output);
const report = { rootCause: 'Hard neutral lower-body replacement at local y204 in frames8/10/11.',
  frames: records, repairedFrames, sourceSha256: digest(readFileSync(sourcePath)),
  baselineFile: 'sources/sakis-attacks-before.png',
  baselineSha256: digest(readFileSync(existsSync(baselinePath) ? baselinePath : target)),
  sha256: digest(readFileSync(destination)), processing: 'Restore each authored source torso/hip/leg silhouette below the waist. Compress only truncated lower-leg run to leave boot clearance, complete missing footwear from existing neutral boots. Blend registration band192..203; preserve all other poses and all upper pixels before192. No paid generation.' };
writeFileSync(destination.replace('.png', '.repair.json'), JSON.stringify(report, null, 2) + '\n');
if (options['--apply'] === 'yes') {
  if (!existsSync(baselinePath)) copyFileSync(target, baselinePath);
  copyFileSync(destination, target);
  const { url, ...layout } = data;
  const metadataPath = target.replace('.png', '.provenance.json');
  const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'));
  metadata.sha256 = report.sha256; metadata.sprite = layout;
  metadata.historicalSharedLowerBodyFrames = metadata.sharedLowerBodyFrames.length ? metadata.sharedLowerBodyFrames :
    metadata.historicalSharedLowerBodyFrames;
  metadata.sharedLowerBodyFrames = [];
  metadata.attackContinuityRepair = report;
  metadata.transformations = metadata.transformations.filter(step => !step.startsWith('For Sakis cross/heavy cells'));
  if (!metadata.transformations.includes(report.processing)) metadata.transformations.push(report.processing);
  writeFileSync(metadataPath, JSON.stringify(metadata, null, 2) + '\n');
  writeFileSync(target.replace('.png', '.json'), JSON.stringify(layout, null, 2) + '\n');
  SPRITE_DATA.plaid = data;
  writeFileSync(resolve(root, 'src/sprite-data.js'), `// Generated sprite registry; update through asset processors.\nexport const SPRITE_DATA = ${JSON.stringify(SPRITE_DATA, null, 2)};\n`);
  const manifestPath = resolve(root, 'generated-assets.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const asset = manifest.assets.find(entry => entry.id === 'plaid-sprites');
  asset.sha256 = report.sha256; asset.sprite = layout;
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
}
console.log(JSON.stringify(report, null, 2));
