import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
for (const key of ['--staging', '--plan', '--ledger', '--ffmpeg']) if (!options[key]) throw new Error(`Missing ${key}`);
const plan = JSON.parse(readFileSync(options['--plan'], 'utf8'));
const ledger = JSON.parse(readFileSync(options['--ledger'], 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const run = (args, input) => {
  const result = spawnSync(options['--ffmpeg'], ['-hide_banner', '-nostdin', '-v', 'error', ...args],
    { input, maxBuffer: 32 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr.toString());
  return result.stdout;
};
const target = resolve(root, 'public/assets/generated/stage');
const archive = resolve(root, 'public/assets/generated/sources/stage');
mkdirSync(target, { recursive: true }); mkdirSync(archive, { recursive: true });
const report = { review: plan.review || 'Animation revision pilot only: user approval pending. Modular case fragments use local physical trajectories; speaker cone moves independently of fixed cabinet.',
  cost: { ...ledger, reservedUsd: ledger.attempts.reduce((sum, attempt) => sum + attempt.reservedUsd, 0) },
  encodedBytes: 0, decodedBytes: 0, assets: [] };
if (report.cost.reservedUsd > ledger.approvedCapUsd + 1e-9) throw new Error('Prop-art budget exceeded');
for (const attempt of ledger.attempts) {
  if (!attempt.status.startsWith('generated-')) continue;
  for (const extension of ['.png', '.provenance.json']) {
    copyFileSync(resolve(options['--staging'], attempt.name + extension), resolve(archive, attempt.name + extension));
  }
}
const manifest = JSON.parse(readFileSync(resolve(root, 'generated-assets.json'), 'utf8'));
manifest.assets = manifest.assets.filter(asset => asset.family !== 'stage-prop');
const data = {};
for (const page of plan.pages) {
  const sourcePath = resolve(options['--staging'], `${page.name}.png`);
  const source = readFileSync(sourcePath);
  const width = source.readUInt32BE(16), height = source.readUInt32BE(20);
  if (width !== 1024 || height !== 1024) throw new Error(`Expected 1024 square source: ${page.name}`);
  const pixels = run(['-i', sourcePath, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1']);
  const normalized = Buffer.alloc(1024 * 1024 * 4);
  const bounds = [];
  for (let frame = 0; frame < 16; frame++) {
    let left = 256, top = 256, right = 0, bottom = 0;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const index = ((Math.floor(frame / 4) * 256 + y) * 1024 + frame % 4 * 256 + x) * 4;
      const [r, g, b] = pixels.subarray(index, index + 3);
      if (r - g > 28 && b - g > 28 || x < 5 || x >= 251 || y < 5 || y >= 251) pixels.fill(0, index, index + 4);
      if (pixels[index + 3] > 32) {
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
      }
    }
    if (right <= left || bottom <= top) throw new Error(`Empty prop frame: ${page.name}/${frame}`);
    bounds.push([left, top, right, bottom]);
    // Keep source scale identical; only center and ground-align the keyed cells.
    const cell = Buffer.alloc(256 * 256 * 4);
    for (let y = 0; y < 256; y++) {
      const from = ((Math.floor(frame / 4) * 256 + y) * 1024 + frame % 4 * 256) * 4;
      pixels.copy(cell, y * 256 * 4, from, from + 256 * 4);
    }
    const scaled = run(['-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', '256x256', '-i', 'pipe:0',
      '-vf', 'scale=224:224:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1'], cell);
    const dx = Math.round(128 - (left + right) * 0.875 / 2), dy = Math.round(244 - bottom * 0.875);
    for (let y = 0; y < 224; y++) for (let x = 0; x < 224; x++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 4 || tx >= 252 || ty < 4 || ty >= 252) continue;
      const from = (y * 224 + x) * 4;
      const to = ((Math.floor(frame / 4) * 256 + ty) * 1024 + frame % 4 * 256 + tx) * 4;
      scaled.copy(normalized, to, from, from + 4);
    }
  }
  const name = `${page.kind}-sprites.png`, output = resolve(target, name);
  run(['-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', '1024x1024', '-i', 'pipe:0',
    '-vf', 'scale=512:512:flags=lanczos', '-frames:v', '1', '-pix_fmt', 'rgba', '-y', output], normalized);
  const bytes = readFileSync(output);
  const runtime = run(['-i', output, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-frames:v', '1', 'pipe:1']);
  const frames = Array.from({ length: 16 }, (_, frame) => {
    let left = 128, top = 128, right = 0, bottom = 0;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const alpha = runtime[((Math.floor(frame / 4) * 128 + y) * 512 + frame % 4 * 128 + x) * 4 + 3];
      if (alpha > 32) { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1); }
    }
    return { contentBox: [left, top, right, bottom] };
  });
  const relative = `public/assets/generated/stage/${name}`;
  const provider = JSON.parse(readFileSync(sourcePath.replace('.png', '.provenance.json'), 'utf8'));
  const metadata = { ...provider, sourceFile: `../sources/stage/${page.name}.png`, sourceSha256: hash(source),
    sha256: hash(bytes), files: [name], processing: { tool: 'tools/process-stage-props.js',
      magentaKey: 'r-g>28 and b-g>28 -> alpha zero; clear5px external source-cell gutters; no background fabrication', sourceBounds: bounds,
      grid: [4, 4], runtimeCell: 128, pivot: [64, 122], scale: 'Uniform 0.4375; cell centering/ground alignment only',
      review: report.review } };
  writeFileSync(output.replace('.png', '.provenance.json'), JSON.stringify(metadata, null, 2) + '\n');
  data[page.kind] = { url: `./${relative}`, cell: 128, columns: 4, rows: 4, pivot: [64, 122], frames };
  report.encodedBytes += bytes.length; report.decodedBytes += 512 * 512 * 4;
  report.assets.push({ kind: page.kind, encodedBytes: bytes.length, sha256: hash(bytes) });
  manifest.assets.push({ id: `stage-${page.kind}`, family: 'stage-prop', path: relative,
    provenance: relative.replace('.png', '.provenance.json'), sha256: hash(bytes),
    background_policy: 'transparent', corner_alpha_policy: 'all-zero', source_size: { width: 512, height: 512 },
    integration: { display_size: { width: page.kind === 'road-case' ? 96 : 144, height: page.kind === 'road-case' ? 96 : 144 },
      physics_role: 'decorative', notes: 'Sprite presentation only. Existing stage.js owns fixed case footing72x44 and exact hazard zone220x80; no generated collision shapes.' } });
}
if (report.encodedBytes > 1024 * 1024 || report.decodedBytes > 2 * 1024 * 1024) throw new Error('Stage atlas budget exceeded');
writeFileSync(resolve(root, 'src/stage-art-data.js'), `// Generated by tools/process-stage-props.js.\nexport const STAGE_ART_DATA = ${JSON.stringify(data, null, 2)};\n`);
writeFileSync(resolve(target, 'authoring-report.json'), JSON.stringify(report, null, 2) + '\n');
writeFileSync(resolve(root, 'generated-assets.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Processed two pilot atlases: ${report.encodedBytes} encoded / ${report.decodedBytes} decoded bytes; reserved $${report.cost.reservedUsd.toFixed(2)}.`);
