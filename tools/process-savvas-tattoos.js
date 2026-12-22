import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { resolve, dirname, basename, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { DRINK_DATA } from '../src/drink-data.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
for (const key of ['--staging', '--plan', '--ledger', '--regions', '--ffmpeg']) if (!options[key]) throw new Error(`Missing ${key}`);
const plan = JSON.parse(readFileSync(options['--plan'], 'utf8'));
const ledger = JSON.parse(readFileSync(options['--ledger'], 'utf8'));
const regions = JSON.parse(readFileSync(options['--regions'], 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const archive = resolve(root, 'public/assets/generated/sources/savvas-tattoos');
mkdirSync(archive, { recursive: true });
const cost = { approvedCapUsd: ledger.approvedCapUsd, reservedUsd: ledger.reservedUsd,
  actualBilledUsd: null, attempts: ledger.attempts };
if (cost.reservedUsd > cost.approvedCapUsd + 1e-9) throw new Error('Tattoo correction budget exceeded');
const report = { version: 1, cost, review: 'Owner approved single-pose interpretation; full corrected set requires owner review.',
  photoPrivacy: 'Only arm crops uploaded with explicit permission; original photographs/crops and their CDN URLs are not distributed.',
  surfaces: [], encodedBytes: 0 };
const manifestPath = resolve(root, 'generated-assets.json'), manifest = json(manifestPath);
const command = (args, input) => {
  const result = spawnSync(options['--ffmpeg'], ['-hide_banner', '-nostdin', '-v', 'error', ...args],
    { input, maxBuffer: 64 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
  return result.stdout;
};
const decode = (path, width, height, crop = null) => {
  const filters = [];
  if (crop) filters.push(`crop=${crop.width}:${crop.height}:${crop.left}:${crop.top}`);
  if (width && height) filters.push(`scale=${width}:${height}:flags=lanczos`);
  return command(['-i', path, ...(filters.length ? ['-vf', filters.join(',')] : []),
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1']);
};
const encode = (path, pixels, width, height, alpha = true) => command(['-f', 'rawvideo', '-pixel_format', 'rgba',
  '-video_size', `${width}x${height}`, '-i', 'pipe:0', '-pix_fmt', alpha ? 'rgba' : 'rgb24',
  '-compression_level', '9', '-pred', 'mixed', '-frames:v', '1', '-y', path], pixels);
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ value >>> 1 : value >>> 1;
  return value >>> 0;
});
function chunk(type, bytes) {
  const name = Buffer.from(type), data = Buffer.concat([name, bytes]);
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ crc >>> 8;
  const length = Buffer.alloc(4), checksum = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([length, data, checksum]);
}
function encodePalette(path, pixels, width, height, colors) {
  const palette = Buffer.from(colors.flat());
  const indices = new Map(colors.map((color, index) => [color.join(','), index]));
  const raw = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4;
    const index = indices.get(`${pixels[at]},${pixels[at + 1]},${pixels[at + 2]}`);
    if (index === undefined) throw new Error('Unexpected non-palette comic pixel');
    raw[y * (width + 1) + x + 1] = index;
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 3;
  writeFileSync(path, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header), chunk('PLTE', palette), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
function bounds(pixels, width, height) {
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4 + 3] > 32) {
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
  }
  if (right <= left || bottom <= top) throw new Error('Empty tattoo sprite frame');
  return [left, top, right, bottom];
}
function components(pixels, width, height) {
  const seen = new Uint8Array(width * height), queue = new Int32Array(width * height), found = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || pixels[start * 4 + 3] <= 32) continue;
    let tail = 1; queue[0] = start; seen[start] = 1;
    for (let cursor = 0; cursor < tail; cursor++) {
      const at = queue[cursor], x = at % width;
      for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (next < 0 || next >= seen.length || seen[next] || pixels[next * 4 + 3] <= 32) continue;
        seen[next] = 1; queue[tail++] = next;
      }
    }
    if (tail > 40) found.push({ count: tail, indices: Array.from(queue.subarray(0, tail)) });
  }
  return found.sort((a, b) => b.count - a.count);
}
function keyMagenta(pixels) {
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at] - pixels[at + 1] > 28 && pixels[at + 2] - pixels[at + 1] > 28) pixels.fill(0, at, at + 4);
  }
}
for (const attempt of ledger.attempts) {
  if (!attempt.status.startsWith('generated-')) continue;
  const filename = `${attempt.name}.png`, source = resolve(options['--staging'], filename);
  copyFileSync(source, resolve(archive, filename));
  const receipt = json(source.replace('.png', '.provenance.json'));
  if (attempt.name === 'savvas-tattoo-pose-pilot-v1') {
    receipt.input.image_urls = receipt.input.image_urls.slice(0, 1);
    receipt.privateReferences = 'Four user-authorized arm-only photographic crops; URLs withheld from public distribution. Complete original receipt retained privately.';
  }
  save(resolve(archive, filename.replace('.png', '.provenance.json')), receipt);
}
function baselineFor(target) {
  const path = resolve(root, target), file = resolve(archive, `${basename(target, '.png')}-before.png`);
  if (!existsSync(file)) copyFileSync(path, file);
  const metadataPath = file.replace('.png', '.provenance.json');
  if (!existsSync(metadataPath)) copyFileSync(path.replace('.png', '.provenance.json'), metadataPath);
  return { path: file, bytes: readFileSync(file), metadata: json(metadataPath) };
}
function updateAsset(target, bytes, metadata, extra = {}) {
  const asset = manifest.assets.find(entry => entry.path === target);
  if (!asset) throw new Error(`Unregistered target: ${target}`);
  asset.sha256 = hash(bytes); Object.assign(asset, extra);
  save(resolve(root, asset.provenance), { ...metadata, sha256: hash(bytes) });
  report.encodedBytes += bytes.length;
}
for (const page of plan.pages) {
  const candidatePath = resolve(options['--staging'], `${page.name}.png`);
  const candidateBytes = readFileSync(candidatePath);
  const receipt = json(candidatePath.replace('.png', '.provenance.json'));
  const sourceRelative = relative(resolve(root, 'public/assets/generated'), resolve(archive, `${page.name}.png`)).replaceAll('\\', '/');
  if (page.kind === 'gameplay' || page.kind === 'drink') {
    const baseline = baselineFor(page.target), sourceWidth = candidateBytes.readUInt32BE(16), sourceHeight = candidateBytes.readUInt32BE(20);
    const source = decode(candidatePath); keyMagenta(source);
    const old = page.kind === 'gameplay' ? SPRITE_DATA.beard : DRINK_DATA.beard;
    const cellWidth = old.cellWidth ?? old.cell, width = cellWidth * old.columns, height = old.cell * old.rows;
    const output = Buffer.alloc(width * height * 4), frames = [];
    const cells = [];
    if (page.kind === 'drink') {
      const groups = components(source, sourceWidth, sourceHeight);
      if (groups.length < 2 || groups[1].count < groups[0].count * 0.3) throw new Error('Cannot isolate both complete drink poses');
      for (const group of groups.slice(0, 2)) {
        const pixels = Buffer.alloc(source.length);
        for (const at of group.indices) source.copy(pixels, at * 4, at * 4, at * 4 + 4);
        cells.push({ pixels, width: sourceWidth, height: sourceHeight, box: bounds(pixels, sourceWidth, sourceHeight) });
      }
      cells.sort((a, b) => a.box[0] - b.box[0]);
    } else {
      for (let frame = 0; frame < 16; frame++) {
        const sw = sourceWidth / 4, sh = sourceHeight / 4, pixels = Buffer.alloc(sw * sh * 4);
        for (let y = 0; y < sh; y++) {
          const at = ((Math.floor(frame / 4) * sh + y) * sourceWidth + frame % 4 * sw) * 4;
          source.copy(pixels, y * sw * 4, at, at + sw * 4);
        }
        const groups = components(pixels, sw, sh), clean = Buffer.alloc(pixels.length);
        if (!groups.length) throw new Error(`Missing gameplay pose${frame}`);
        for (const at of groups[0].indices) pixels.copy(clean, at * 4, at * 4, at * 4 + 4);
        cells.push({ pixels: clean, width: sw, height: sh, box: bounds(clean, sw, sh) });
      }
    }
    const upright = cells[0].box[3] - cells[0].box[1];
    const factor = page.kind === 'gameplay' ? (old.frames[0].contentBox[3] - old.frames[0].contentBox[1]) / upright :
      Math.min(140 / Math.max(...cells.map(cell => cell.box[3] - cell.box[1])),
        116 / Math.max(...cells.map(cell => cell.box[2] - cell.box[0])));
    for (const [frame, cell] of cells.entries()) {
      const [left, top, right, bottom] = cell.box;
      const crop = Buffer.alloc((right - left) * (bottom - top) * 4);
      for (let y = top; y < bottom; y++) cell.pixels.copy(crop, (y - top) * (right - left) * 4,
        (y * cell.width + left) * 4, (y * cell.width + right) * 4);
      const sw = Math.round((right - left) * factor), sh = Math.round((bottom - top) * factor);
      const scaled = command(['-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${right - left}x${bottom - top}`,
        '-i', 'pipe:0', '-vf', `scale=${sw}:${sh}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1'], crop);
      const oldBox = old.frames[frame].contentBox;
      const dx = page.kind === 'drink' ? 6 : Math.round((oldBox[0] + oldBox[2] - sw) / 2);
      const dy = (page.kind === 'drink' ? 150 : 301) - sh;
      if (dx < 4 || dx + sw > cellWidth - 4 || dy < 4) throw new Error(`Corrected sprite would clip: ${page.name}/${frame}`);
      const framed = Buffer.alloc(cellWidth * old.cell * 4);
      for (let y = 0; y < sh; y++) scaled.copy(framed, ((dy + y) * cellWidth + dx) * 4, y * sw * 4, (y + 1) * sw * 4);
      for (let y = 0; y < old.cell; y++) framed.copy(output,
        ((Math.floor(frame / old.columns) * old.cell + y) * width + frame % old.columns * cellWidth) * 4,
        y * cellWidth * 4, (y + 1) * cellWidth * 4);
      frames.push({ ...old.frames[frame], contentBox: bounds(framed, cellWidth, old.cell) });
    }
    const data = { ...old, frames }, { url, ...layout } = data;
    if (page.kind === 'gameplay') {
      SPRITE_DATA.beard = data;
      save(resolve(root, 'public/assets/generated/beard-sprites.json'), layout);
    } else DRINK_DATA.beard = data;
    encode(resolve(root, page.target), output, width, height);
    const bytes = readFileSync(resolve(root, page.target)), provenance = { ...receipt,
      sourceFile: sourceRelative, sourceSha256: hash(candidateBytes), files: [basename(page.target)],
      [page.kind === 'gameplay' ? 'sprite' : 'drinking']: layout,
      processing: { tool: 'tools/process-savvas-tattoos.js', steps: ['key magenta to alpha', 'isolate connected pose silhouettes', 'uniform scale', 'align existing pivots and complete-pose margins'] },
      tattooDesign: { id: 'savvas-reference-tattoos-v1', approvedPilot: 'savvas-tattoo-pose-pilot-v1' } };
    updateAsset(page.target, bytes, provenance, page.kind === 'gameplay' ? { sprite: layout } : { drinking: layout });
    report.surfaces.push({ path: page.target, kind: page.kind, source: page.name, sha256: hash(bytes),
      baselineSha256: hash(baseline.bytes), frames: frames.length });
    continue;
  }
  const targets = page.kind === 'leader-page' ? [1, 2].map(index => ({
    path: `public/assets/generated/leaders/${page.id}-${index + 1}.png`, panel: index,
  })) : [{ path: page.target, panel: null }];
  for (const target of targets) {
    const baseline = baselineFor(target.path), width = baseline.bytes.readUInt32BE(16), height = baseline.bytes.readUInt32BE(20);
    const original = decode(baseline.path), output = Buffer.from(original);
    const cw = candidateBytes.readUInt32BE(16), ch = candidateBytes.readUInt32BE(20);
    const crop = target.panel === null ? null : { left: 0, top: Math.round(ch * target.panel / 3),
      width: cw, height: Math.round(ch * (target.panel + 1) / 3) - Math.round(ch * target.panel / 3) };
    const corrected = decode(candidatePath, width, height, crop);
    const key = page.kind === 'leader-page' ? page.id : basename(page.target, '.png'), boxes = regions[key];
    if (!boxes?.length) throw new Error(`Missing manually reviewed Savvas regions: ${key}`);
    const colors = [], colorMap = new Map();
    if (target.panel !== null) for (let at = 0; at < original.length; at += 4) {
      const color = `${original[at]},${original[at + 1]},${original[at + 2]}`;
      if (!colorMap.has(color)) { colorMap.set(color, colors.length); colors.push([original[at], original[at + 1], original[at + 2]]); }
    }
    if (colors.length > 256) throw new Error('Leader source must retain its bounded existing palette');
    let changed = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const nx = x / width, ny = target.panel === null ? y / height : (target.panel + y / height) / 3;
      const box = boxes.find(([l, t, r, b]) => nx > l && nx < r && ny > t && ny < b);
      if (!box) continue;
      const at = (y * width + x) * 4, [r, g, b] = original.subarray(at, at + 3);
      if (r < 90 || r - g < 5 || r - b < 15 || g - b < 3) continue;
      const oldLum = r * 0.299 + g * 0.587 + b * 0.114;
      const newLum = corrected[at] * 0.299 + corrected[at + 1] * 0.587 + corrected[at + 2] * 0.114;
      if (newLum >= oldLum * 0.9) continue;
      const distance = Math.min(nx - box[0], box[2] - nx, ny - box[1], box[3] - ny);
      const feather = Math.min(1, distance * Math.max(width, height) / 3);
      const factor = 1 - (1 - Math.max(0.25, newLum / oldLum)) * feather;
      let color = [r, g, b].map(channel => Math.round(channel * factor));
      if (colors.length) color = colors.reduce((best, entry) =>
        entry.reduce((sum, channel, index) => sum + (channel - color[index]) ** 2, 0) <
        best.reduce((sum, channel, index) => sum + (channel - color[index]) ** 2, 0) ? entry : best, colors[0]);
      if (color.every((channel, index) => channel === original[at + index])) continue;
      for (let channel = 0; channel < 3; channel++) output[at + channel] = color[channel];
      changed++;
    }
    if (changed < 5) throw new Error(`No meaningful arm correction: ${target.path}`);
    if (colors.length) encodePalette(resolve(root, target.path), output, width, height, colors);
    else encode(resolve(root, target.path), output, width, height, false);
    const bytes = readFileSync(resolve(root, target.path)), metadata = { ...baseline.metadata,
      tattooCorrection: { ...receipt, sourceFile: `../${sourceRelative}`, sourceSha256: hash(candidateBytes),
        baselineFile: relative(dirname(resolve(root, target.path)), baseline.path).replaceAll('\\', '/'),
        baselineSha256: hash(baseline.bytes), regions: boxes, normalizedPagePanel: target.panel,
        changedPixels: changed, process: 'Only darken original exposed-skin pixels inside manually reviewed Savvas arm rectangles using generated tattoo luminance. Preserve every pixel outside regions, original anatomy and existing ink. Preserve existing leader palette exactly.' } };
    updateAsset(target.path, bytes, metadata);
    report.surfaces.push({ path: target.path, kind: page.kind, source: page.name, changedPixels: changed, sha256: hash(bytes) });
  }
}
writeFileSync(resolve(root, 'src/sprite-data.js'), `// Generated sprite registry; update through asset processors.\nexport const SPRITE_DATA = ${JSON.stringify(SPRITE_DATA, null, 2)};\n`);
writeFileSync(resolve(root, 'src/drink-data.js'), `// Generated drinking registry; update through asset processors.\nexport const DRINK_DATA = ${JSON.stringify(DRINK_DATA, null, 2)};\n`);
const leaderPath = resolve(root, 'public/assets/generated/leaders/authoring-report.json'), leader = json(leaderPath);
leader.encodedBytes = 0;
for (const page of leader.pages) for (const panel of page.panels) {
  const bytes = readFileSync(resolve(root, `public/assets/generated/leaders/${panel.name}`));
  panel.sha256 = hash(bytes); panel.encodedBytes = bytes.length; leader.encodedBytes += bytes.length;
}
if (leader.encodedBytes > 6 * 1024 * 1024) throw new Error('Corrected leader panels exceed6MiB');
leader.tattooCorrection = { report: '../savvas-tattoo-report.json', costIsSeparateFromOriginalArt: true };
save(leaderPath, leader);
const correctedPaths = new Set(report.surfaces.map(surface => surface.path));
report.protectedAssets = manifest.assets.filter(asset => !correctedPaths.has(asset.path))
  .map(asset => ({ path: asset.path, sha256: hash(readFileSync(resolve(root, asset.path))) }));
report.protectedAssets.push({ path: 'public/assets/drunkard-band.jpg',
  sha256: hash(readFileSync(resolve(root, 'public/assets/drunkard-band.jpg'))) });
save(manifestPath, manifest);
save(resolve(root, 'public/assets/generated/savvas-tattoo-report.json'), report);
console.log(`Processed${report.surfaces.length} tattoo surfaces, $${cost.reservedUsd.toFixed(2)}/$${cost.approvedCapUsd.toFixed(2)} reserved. Non-Savvas comic pixels preserved; original hero-free past panels untouched.`);
