import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFile(resolve(root, path), 'utf8');
const modules = ['signatures', 'bindings', 'config', 'animation', 'sprite-data', 'villain-data', 'assist-data', 'drink-data', 'sprites', 'assists', 'simulation', 'input', 'device-input', 'controls-ui', 'save', 'audio', 'renderer', 'intro', 'encores', 'main'];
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
  const data = await readFile(resolve(root, asset.path));
  javascript = javascript.replaceAll(JSON.stringify(relativeUrl), JSON.stringify(`data:image/png;base64,${data.toString('base64')}`));
}
new Script(javascript, { filename: 'drunkard-runtime.js' });
let css = await read('src/style.css');
let html = await read('index.html');
for (const [filename, mime] of [['drunkard-band.jpg', 'image/jpeg'], ['drunkard-cover.png', 'image/png'], ['drunkard-logo.png', 'image/png']]) {
  const image = await readFile(resolve(root, `public/assets/${filename}`));
  const imageUrl = `data:${mime};base64,${image.toString('base64')}`;
  css = css.replaceAll(`../public/assets/${filename}`, imageUrl);
  html = html.replaceAll(`./public/assets/${filename}`, imageUrl);
}
html = html.replace('<link rel="stylesheet" href="./src/style.css">', `<style>${css}</style>`);
html = html.replace('<script type="module" src="./src/main.js"></script>',
  `<script type="module">\n${javascript.replaceAll('</script', '<\\/script')}\n</script>`);
if (/(?:src|href)="\.\/(?:src|public)\//.test(html)) throw new Error('Release contains unresolved local assets.');
await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(resolve(root, 'dist/index.html'), html);
console.log(`Built dist/index.html (${Math.round(Buffer.byteLength(html) / 1024)} KiB). All assets embedded; no install or CDN needed.`);
