import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { MUSIC_TRACKS, MUSIC_BUDGET } from '../src/music-data.js';
import { SFX_ASSETS, SFX_BUDGET } from '../src/sfx-data.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const modules = ['signatures', 'signature-art-data', 'signature-art', 'bindings', 'config', 'performance', 'performance-ui', 'stage', 'voice-profiles', 'impact', 'animation', 'sprite-data', 'villain-data', 'assist-data', 'drink-data', 'sprites', 'stage-art-data', 'stage-art', 'background-art-data', 'background-art', 'leader-stories', 'leader-story-art', 'leaders', 'assists', 'thunder', 'simulation', 'input', 'device-input', 'controls-ui', 'save', 'checkpoints', 'music-data', 'music', 'sfx-data', 'sfx', 'audio', 'renderer', 'intro', 'encores', 'frame-clock', 'fullscreen', 'main'];
let javascript = '';
for (const name of modules) {
  const source = await read(`src/${name}.js`);
  // Runtime modules deliberately use only single-line local named imports.
  const stripped = source.replace(/^import .+ from '\.\/[^']+';\r?\n/gm, '').replace(/^export /gm, '');
  if (/^import |^export /m.test(stripped)) throw new Error(`Unsupported module syntax in ${name}`);
  javascript += `\n// ${name}\n${stripped}`;
}
const acceptedAssets = JSON.parse(await read('generated-assets.json'));
for (const asset of acceptedAssets.assets) {
  const relativeUrl = `./${asset.path}`;
  if (!javascript.includes(JSON.stringify(relativeUrl))) throw new Error(`Generated artwork is not wired: ${asset.id}`);
  const embeddedPath = asset.embedded_path || asset.path;
  const data = await readFile(resolve(root, embeddedPath));
  const mime = /\.webp$/i.test(embeddedPath) ? 'image/webp' : /\.jpe?g$/i.test(embeddedPath) ? 'image/jpeg' : 'image/png';
  javascript = javascript.replaceAll(JSON.stringify(relativeUrl), JSON.stringify(`data:${mime};base64,${data.toString('base64')}`));
}
let musicBytes = 0;
for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
  if (!javascript.includes(JSON.stringify(track.url))) throw new Error(`Music is not wired: ${id}`);
  const data = await readFile(resolve(root, track.url));
  musicBytes += data.length;
  javascript = javascript.replaceAll(JSON.stringify(track.url), JSON.stringify(`data:audio/mpeg;base64,${data.toString('base64')}`));
}
if (musicBytes > MUSIC_BUDGET.encodedBytes) throw new Error('Music exceeds its encoded payload budget.');
let sfxBytes = 0;
for (const [id, url] of Object.entries(SFX_ASSETS)) {
  if (!javascript.includes(JSON.stringify(url))) throw new Error(`Sound effect is not wired: ${id}`);
  const data = await readFile(resolve(root, url));
  sfxBytes += data.length;
  javascript = javascript.replaceAll(JSON.stringify(url), JSON.stringify(`data:audio/mpeg;base64,${data.toString('base64')}`));
}
if (sfxBytes > SFX_BUDGET.encodedBytes) throw new Error('Sound effects exceed their encoded payload budget.');
new Script(javascript, { filename: 'drunkard-runtime.js' });
let css = await read('src/style.css');
let html = await read('index.html');
for (const [filename, mime] of [['drunkard-band.jpg', 'image/jpeg'], ['drunkard-logo.png', 'image/png']]) {
  const image = await readFile(resolve(root, `public/assets/${filename}`));
  const imageUrl = `data:${mime};base64,${image.toString('base64')}`;
  css = css.replaceAll(`../public/assets/${filename}`, imageUrl);
  html = html.replaceAll(`./public/assets/${filename}`, imageUrl);
}
html = html.replace('<link rel="stylesheet" href="./src/style.css">', `<style>${css}</style>`);
html = html.replace('<script type="module" src="./src/main.js"></script>',
  `<script type="module">\n${javascript.replaceAll('</script', '<\\/script')}\n</script>`);
if (/(?:src|href)="\.\/(?:src|public)\//.test(html)) throw new Error('Release contains unresolved local assets.');
if (Buffer.byteLength(html) > 64 * 1024 * 1024) throw new Error('Offline HTML exceeds the 64 MiB payload budget.');
await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(resolve(root, 'dist/index.html'), html);
console.log(`Built dist/index.html (${Math.round(Buffer.byteLength(html) / 1024)} KiB). All assets embedded; no install or CDN needed.`);
