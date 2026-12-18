import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { SFX_ASSETS, SFX_BUDGET, SFX_CUES } from '../src/sfx-data.js';

const sfxRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
for (const key of ['--staging', '--plan', '--ledger', '--ffmpeg']) if (!args[key]) throw new Error(`Missing ${key}`);
const plan = JSON.parse(readFileSync(args['--plan'], 'utf8'));
if (args['--repairs']) {
  const repairs = JSON.parse(readFileSync(args['--repairs'], 'utf8'));
  for (const repair of repairs.tracks) {
    const track = plan.tracks.find(entry => entry.id === repair.id);
    if (!track) throw new Error(`Unknown repair ${repair.id}`);
    Object.assign(track, repair, { sourceName: repair.sourceName || `${repair.id}-realistic-v2` });
  }
  if (args['--voices']) {
    const voices = JSON.parse(readFileSync(args['--voices'], 'utf8'));
    for (const track of voices.tracks) {
      if (plan.tracks.some(entry => entry.id === track.id)) throw new Error(`Duplicate voice sample ${track.id}`);
      plan.tracks.push(track);
    }
  }
}
const ledger = JSON.parse(readFileSync(args['--ledger'], 'utf8'));
const hashSfx = bytes => createHash('sha256').update(bytes).digest('hex');
function runSfxFfmpeg(parameters, input) {
  const result = spawnSync(args['--ffmpeg'], ['-hide_banner', '-nostdin', ...parameters], { input, maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result.stdout;
}
function decodeSfx(file) { return runSfxFfmpeg(['-i', file, '-ar', '44100', '-ac', '1', '-f', 'f32le', 'pipe:1']); }
function sfxMetrics(pcm) {
  let peak = 0, power = 0;
  for (let index = 0; index < pcm.length; index += 4) {
    const sample = pcm.readFloatLE(index);
    if (!Number.isFinite(sample)) throw new Error('Non-finite sound sample');
    peak = Math.max(peak, Math.abs(sample));
    power += sample * sample;
  }
  return { seconds: pcm.length / 4 / 44100, peak, rms: Math.sqrt(power / (pcm.length / 4)) };
}
const report = { format: 1, encodedBytes: 0, decodedBytesAt48000: 0, tracks: {},
  authorship: 'Original AI-assisted text-only Foley/instrument descriptions and user-approved generic adult nonverbal pain reactions. No band recordings, commercial samples, uploaded voices or real-person cloning used as inputs.',
  listening: 'Automated onset/format/peak checks only; full-tour headphones/speakers and real-device listening remain manual.' };
for (const track of plan.tracks) {
  if (!Object.hasOwn(SFX_ASSETS, track.id)) throw new Error(`Unknown runtime sample ${track.id}`);
  const sourceName = track.sourceName || track.id;
  const source = resolve(args['--staging'], `${sourceName}.mp3`);
  const pcm = decodeSfx(source);
  const initial = sfxMetrics(pcm);
  if (initial.peak < 0.0001) throw new Error(`Silent generated source: ${track.id}`);
  const threshold = Math.max(0.0001, initial.peak * 0.015);
  let start = 0, end = pcm.length / 4;
  while (start < end && Math.abs(pcm.readFloatLE(start * 4)) < threshold) start++;
  start = Math.max(0, start - 44);
  while (end > start && Math.abs(pcm.readFloatLE((end - 1) * 4)) < threshold) end--;
  end = Math.min(end + 220, pcm.length / 4, start + Math.round(track.seconds * 44100));
  if (end - start < 100) throw new Error(`Generated source has no usable transient: ${track.id}`);
  const edited = Buffer.alloc((end - start) * 4);
  let croppedPeak = 0;
  for (let frame = start; frame < end; frame++) croppedPeak = Math.max(croppedPeak, Math.abs(pcm.readFloatLE(frame * 4)));
  for (let frame = 0; frame < end - start; frame++) {
    const envelope = Math.min(1, frame / 44, (end - start - 1 - frame) / 352);
    edited.writeFloatLE(pcm.readFloatLE((frame + start) * 4) / croppedPeak * 0.44 * envelope, frame * 4);
  }
  const fadedPeak = sfxMetrics(edited).peak;
  for (let frame = 0; frame < edited.length; frame += 4) edited.writeFloatLE(edited.readFloatLE(frame) / fadedPeak * 0.42, frame);
  const output = resolve(sfxRoot, SFX_ASSETS[track.id]);
  mkdirSync(dirname(output), { recursive: true });
  runSfxFfmpeg(['-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', 'pipe:0', '-codec:a', 'libmp3lame',
    '-b:a', '64k', '-map_metadata', '-1', '-y', output], edited);
  const decoded = decodeSfx(output);
  const metrics = sfxMetrics(decoded);
  if (metrics.peak > 0.5 || metrics.seconds > SFX_BUDGET.sampleSeconds) throw new Error(`Processed sample exceeds peak/duration contract: ${track.id}`);
  const encoded = readFileSync(output);
  const provenance = JSON.parse(readFileSync(resolve(args['--staging'], `${sourceName}.provenance.json`), 'utf8'));
  const voiceProfile = ['male', 'female', 'neutral'].find(profile => SFX_CUES[`pain-${profile}`].assets.includes(track.id)) || null;
  const metadata = { id: track.id, sourceName, vocalReaction: Boolean(track.vocal), voiceProfile,
    sourceSha256: hashSfx(readFileSync(source)), encodedSha256: hashSfx(encoded),
    encodedBytes: encoded.length, ...metrics, peakDbFs: 20 * Math.log10(metrics.peak), sourceOnsetSeconds: start / 44100,
    processing: 'FFmpeg mono 44.1kHz MP3 64kbps; threshold onset trim, bounded tail, 1ms/8ms edge fades, final normalized PCM peak0.42.',
    catalogLicenseType: 'commercial', licenseReferences: ['https://fal.ai/terms', 'https://fal.ai/models/fal-ai/elevenlabs/sound-effects/v2'],
    provenance };
  writeFileSync(output.replace(/\.mp3$/, '.provenance.json'), `${JSON.stringify(metadata, null, 2)}\n`);
  report.tracks[track.id] = metadata;
  report.encodedBytes += encoded.length;
  report.decodedBytesAt48000 += Math.ceil(metrics.seconds * 48000) * 4;
  console.log(`${track.id}: ${metrics.seconds.toFixed(3)}s, ${metadata.peakDbFs.toFixed(2)} dBFS, ${encoded.length} bytes`);
}
if (Object.keys(report.tracks).length !== Object.keys(SFX_ASSETS).length) throw new Error('Incomplete sound pack');
if (report.encodedBytes > SFX_BUDGET.encodedBytes || report.decodedBytesAt48000 > SFX_BUDGET.decodedBytes) throw new Error('Sound pack exceeds runtime memory/payload budget');
report.cost = { ...ledger, estimatedUsd: Number(ledger.attempts.reduce((sum, attempt) => sum + attempt.estimatedUsd, 0).toFixed(6)),
  reservedUsd: Number(ledger.attempts.reduce((sum, attempt) => sum + attempt.reservedUsd, 0).toFixed(6)) };
if (report.cost.reservedUsd > ledger.approvedCapUsd + 1e-6) throw new Error('Approved SFX generation cap exceeded');
writeFileSync(resolve(sfxRoot, 'public/assets/sfx/authoring-report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(`SFX total: ${report.encodedBytes} encoded bytes, ${report.decodedBytesAt48000} decoded bytes at48kHz; estimated $${report.cost.estimatedUsd.toFixed(3)}, reserved $${report.cost.reservedUsd.toFixed(3)}.`);
