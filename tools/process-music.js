import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { MUSIC_TRACKS, MUSIC_BUDGET, musicLoopSeconds } from '../src/music-data.js';

const musicRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const options = Object.fromEntries(Array.from({ length: (process.argv.length - 2) / 2 }, (_, index) =>
  [process.argv[2 + index * 2], process.argv[3 + index * 2]]));
for (const name of ['--staging', '--band', '--ffmpeg', '--ledger']) {
  if (!options[name]) throw new Error(`Missing ${name}`);
}
const hashAudio = (bytes) => createHash('sha256').update(bytes).digest('hex');
function ffmpegAudio(args, input) {
  const result = spawnSync(options['--ffmpeg'], ['-hide_banner', '-nostdin', ...args], { input, maxBuffer: 128 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result;
}
function loudnessReport(bytes) {
  const match = bytes.toString().match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!match) throw new Error('FFmpeg did not return loudness measurements');
  return JSON.parse(match[0]);
}
function pcmMusic(input) {
  return ffmpegAudio(['-i', input, '-f', 'f32le', '-ar', '44100', '-ac', '2', 'pipe:1']).stdout;
}
function circularMusic(pcm, track) {
  const frames = Math.round(musicLoopSeconds(track) * 44100);
  const overlap = Math.round(4 * (track.beats || 4) * 60 / track.bpm * 44100);
  const available = pcm.length / 8;
  if (available + 4 < frames + overlap) throw new Error('Source too short for authored loop and overlap');
  const result = Buffer.alloc(frames * 8);
  for (let frame = 0; frame < frames; frame++) {
    for (let channel = 0; channel < 2; channel++) {
      let value;
      if (frame < frames - overlap) value = pcm.readFloatLE(((frame + overlap) * 2 + channel) * 4);
      else {
        const index = frame - (frames - overlap);
        const weight = (1 - Math.cos(Math.PI * index / (overlap - 1))) / 2;
        const tail = Math.min(available - 1, frames + index);
        value = pcm.readFloatLE((tail * 2 + channel) * 4) * (1 - weight) +
          pcm.readFloatLE((index * 2 + channel) * 4) * weight;
      }
      result.writeFloatLE(value, (frame * 2 + channel) * 4);
    }
  }
  return result;
}
const musicReport = { format: 1, encodedBytes: 0, tracks: {}, listening: 'Only the relaxed disco direction has user listening approval. Full-tour musical-loop, vocal, balance and fatigue review remains manual.' };
for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
  const sourceName = id === 'disco-venue' ? 'disco-venue-pilot-v2-relaxed' : id;
  const source = track.kind === 'song' ? options['--band'] : resolve(options['--staging'], `${sourceName}.wav`);
  const sourceHash = hashAudio(readFileSync(source));
  let pcm = pcmMusic(source);
  if (track.kind !== 'song') pcm = circularMusic(pcm, track);
  const rawArgs = ['-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', 'pipe:0'];
  const measured = loudnessReport(ffmpegAudio([...rawArgs, '-af', 'loudnorm=I=-18:TP=-2:LRA=11:print_format=json', '-f', 'null', '-'], pcm).stderr);
  const normalization = `loudnorm=I=-18:TP=-2:LRA=11:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`;
  const output = resolve(musicRoot, track.url);
  mkdirSync(dirname(output), { recursive: true });
  ffmpegAudio([...rawArgs, '-af', normalization, '-ar', '44100', '-ac', '2', '-codec:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', '-y', output], pcm);
  const finalLevel = loudnessReport(ffmpegAudio(['-i', output, '-af', 'loudnorm=I=-18:TP=-2:LRA=11:print_format=json', '-f', 'null', '-']).stderr);
  if (Number(finalLevel.input_tp) > -1 || Math.abs(Number(finalLevel.input_i) + 18) > 1) throw new Error(`Mix target failed: ${id}`);
  const decoded = pcmMusic(output);
  const frames = decoded.length / 8;
  let seamStep = 0, maxInternalStep = 0;
  for (let channel = 0; channel < 2; channel++) {
    seamStep = Math.max(seamStep, Math.abs(decoded.readFloatLE(channel * 4) - decoded.readFloatLE(((frames - 1) * 2 + channel) * 4)));
    for (let frame = 1; frame < frames; frame++) maxInternalStep = Math.max(maxInternalStep,
      Math.abs(decoded.readFloatLE((frame * 2 + channel) * 4) - decoded.readFloatLE(((frame - 1) * 2 + channel) * 4)));
  }
  if (track.kind !== 'song' && seamStep > Math.max(0.015, maxInternalStep * 0.5)) throw new Error(`Loop sample discontinuity: ${id}`);
  const encoded = readFileSync(output);
  musicReport.encodedBytes += encoded.length;
  const metadata = { id, sourceFile: basename(source), sourceSha256: sourceHash, encodedSha256: hashAudio(encoded),
    encodedBytes: encoded.length, seconds: frames / 44100, integratedLufs: Number(finalLevel.input_i),
    truePeakDb: Number(finalLevel.input_tp), seamStep, maxInternalStep, processing: 'FFmpeg 44.1kHz stereo MP3 96kbps, two-pass -18 LUFS / -2dBTP; venue loops use four-bar cosine circular overlap.',
    authorship: track.kind === 'song' ? 'Born As Demons by Drunkard. Band-supplied composition/master; user expressly permitted public downloadable/offline game distribution. No AI upload.' :
      'Original AI-assisted instrumental candidate, text-only genre prompt. fal catalog license_type commercial; no exclusive copyright claim.',
    provenance: track.kind === 'song' ? { suppliedBy: 'User', distributionPermissionConfirmed: true, sourceReference: 'https://youtu.be/Oj4mv7OxJ0Q' } :
      JSON.parse(readFileSync(resolve(options['--staging'], `${sourceName}.provenance.json`), 'utf8')) };
  writeFileSync(output.replace(/\.mp3$/, '.provenance.json'), `${JSON.stringify(metadata, null, 2)}\n`);
  musicReport.tracks[id] = metadata;
  console.log(`${id}: ${metadata.seconds.toFixed(2)}s, ${metadata.integratedLufs} LUFS, ${metadata.truePeakDb} dBTP, ${encoded.length} bytes`);
}
if (musicReport.encodedBytes > MUSIC_BUDGET.encodedBytes) throw new Error('Encoded music budget exceeded');
const ledger = JSON.parse(readFileSync(options['--ledger'], 'utf8'));
musicReport.cost = { approvedCapUsd: ledger.approvedCapUsd, attempts: ledger.attempts,
  estimatedUsd: ledger.attempts.reduce((sum, attempt) => sum + attempt.estimatedUsd, 0),
  reservedUsd: ledger.attempts.reduce((sum, attempt) => sum + attempt.reservedUsd, 0), actualBilledUsd: null,
  pricing: ledger.pricing, licenseEvidence: { catalogLicenseType: 'commercial', model: 'cassetteai/music-generator',
    catalogUrl: 'https://api.fal.ai/v1/models?endpoint_id=cassetteai%2Fmusic-generator', terms: ['https://fal.ai/terms', 'https://cassetteai.com/terms'] } };
if (musicReport.cost.reservedUsd > musicReport.cost.approvedCapUsd) throw new Error('Approved generation budget exceeded');
writeFileSync(resolve(musicRoot, 'public/assets/music/authoring-report.json'), `${JSON.stringify(musicReport, null, 2)}\n`);
console.log(`Total encoded music: ${musicReport.encodedBytes} bytes; generation estimate $${musicReport.cost.estimatedUsd.toFixed(3)}.`);
