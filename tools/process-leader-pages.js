import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { LEADER_STORIES } from '../src/leader-stories.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
for (const key of ['--staging', '--plan', '--ledger', '--ffmpeg']) if (!options[key]) throw new Error(`Missing ${key}`);
const plan = JSON.parse(readFileSync(options['--plan'], 'utf8'));
const ledger = JSON.parse(readFileSync(options['--ledger'], 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(readFileSync(resolve(root, 'generated-assets.json'), 'utf8'));
manifest.assets = manifest.assets.filter(asset => asset.family !== 'leader-story');
const mapping = {}, report = { version: 1, pages: [], encodedBytes: 0,
  setting: 'Eight fictional club leaders in Ladadika, Thessaloniki. All story text is editable in leader-stories.js.',
  review: 'Technical dimension/crop/provenance checks; image composition and character/story consistency require visual review.' };
const sourceArchive = resolve(root, 'public/assets/generated/sources/leaders');
mkdirSync(sourceArchive, { recursive: true });
for (const attempt of ledger.attempts) {
  if (!attempt.status.startsWith('generated-')) continue;
  for (const extension of ['.png', '.provenance.json']) {
    copyFileSync(resolve(options['--staging'], `${attempt.name}${extension}`), resolve(sourceArchive, `${attempt.name}${extension}`));
  }
}
for (const page of plan.pages) {
  const sourcePath = resolve(options['--staging'], `${page.name}.png`);
  const source = readFileSync(sourcePath);
  if (source.toString('ascii', 1, 4) !== 'PNG') throw new Error(`Not PNG: ${page.name}`);
  const width = source.readUInt32BE(16), height = source.readUInt32BE(20);
  if (width < 640 || height < 960 || Math.abs(width / height - 9 / 16) > 0.04) throw new Error(`Invalid page geometry: ${page.name}`);
  const provider = JSON.parse(readFileSync(resolve(options['--staging'], `${page.name}.provenance.json`), 'utf8'));
  if (!provider.requestId || !LEADER_STORIES[page.key]) throw new Error('Missing story or provenance');
  const originals = resolve(root, 'public/assets/generated/sources/leaders');
  const target = resolve(root, 'public/assets/generated/leaders');
  mkdirSync(originals, { recursive: true }); mkdirSync(target, { recursive: true });
  copyFileSync(sourcePath, resolve(originals, `${page.name}.png`));
  writeFileSync(resolve(originals, `${page.name}.provenance.json`), JSON.stringify(provider, null, 2) + '\n');
  mapping[page.key] = [];
  const pageRecord = { key: page.key, name: page.name, width, height, sourceSha256: hash(source), panels: [] };
  for (let panel = 0; panel < 3; panel++) {
    const top = Math.round(height * panel / 3), bottom = Math.round(height * (panel + 1) / 3);
    const name = `${page.id}-${panel + 1}.png`, output = resolve(target, name);
    const run = spawnSync(options['--ffmpeg'], ['-hide_banner', '-nostdin', '-v', 'error', '-i', sourcePath,
      '-filter_complex', `[0:v]crop=${width}:${bottom - top}:0:${top},scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=sierra2_4a`,
      '-frames:v', '1', '-y', output]);
    if (run.error || run.status !== 0) throw run.error || new Error(run.stderr.toString());
    const bytes = readFileSync(output), relative = `public/assets/generated/leaders/${name}`;
    report.encodedBytes += bytes.length;
    mapping[page.key].push(`./${relative}`);
    const metadata = { ...provider, sourceFile: `../sources/leaders/${page.name}.png`, sourceSha256: hash(source),
      files: [name], sha256: hash(bytes), storyKey: page.key, panelIndex: panel,
      setting: { city: 'Thessaloniki', district: 'Ladadika' },
      processing: { tool: 'tools/process-leader-pages.js', crop: { left: 0, top, width, height: bottom - top },
        outputWidth: bytes.readUInt32BE(16), outputHeight: bytes.readUInt32BE(20), paletteColors: 192,
        notes: 'Split only the authored thirds, Lanczos resize to640px, palette quantize for offline budget. No anatomy retouching or baked dialogue.' } };
    writeFileSync(output.replace(/\.png$/, '.provenance.json'), JSON.stringify(metadata, null, 2) + '\n');
    manifest.assets.push({ id: `leader-story-${page.id}-${panel + 1}`, family: 'leader-story', path: relative,
      provenance: relative.replace(/\.png$/, '.provenance.json'), sha256: hash(bytes),
      background_policy: 'full-bleed', source_size: { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) },
      integration: { display_size: { width: 1280, height: 720 }, physics_role: 'decorative',
        notes: 'Contain the complete story panel. Text/dialogue in HTML; no combat or provider calls.' } });
    pageRecord.panels.push({ name, encodedBytes: bytes.length, sha256: hash(bytes), crop: metadata.processing.crop });
  }
  report.pages.push(pageRecord);
  console.log(`${page.id}: ${width}x${height}, three original entrance scenes`);
}
if (report.encodedBytes > 6 * 1024 * 1024) throw new Error('Leader stories exceed6MiB encoded budget');
report.cost = { ...ledger, estimatedUsd: ledger.attempts.reduce((sum, a) => sum + a.estimatedUsd, 0),
  reservedUsd: ledger.attempts.reduce((sum, a) => sum + a.reservedUsd, 0) };
if (report.cost.reservedUsd > ledger.approvedCapUsd + 1e-6) throw new Error('Approved art cap exceeded');
writeFileSync(resolve(root, 'src/leader-story-art.js'), `// Generated by tools/process-leader-pages.js.\nexport const LEADER_STORY_ART = ${JSON.stringify(mapping, null, 2)};\n`);
writeFileSync(resolve(root, 'public/assets/generated/leaders/authoring-report.json'), JSON.stringify(report, null, 2) + '\n');
writeFileSync(resolve(root, 'generated-assets.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`24 illustrated story panels, ${report.encodedBytes} encoded bytes, estimated$${report.cost.estimatedUsd.toFixed(2)}.`);
