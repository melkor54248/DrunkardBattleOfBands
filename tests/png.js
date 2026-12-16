import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export function decodeRgba(path) {
  const file = readFileSync(path);
  assert.equal(file.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  const width = file.readUInt32BE(16), height = file.readUInt32BE(20);
  assert.equal(file[24], 8);
  assert.equal(file[25], 6, 'Atlas must use real RGBA, not a baked matte or palette.');
  assert.equal(file[28], 0);
  const chunks = [];
  for (let offset = 8; offset < file.length;) {
    const length = file.readUInt32BE(offset), type = file.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(file.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const compressed = inflateSync(Buffer.concat(chunks));
  assert.equal(compressed.length, (width * 4 + 1) * height);
  const pixels = Buffer.alloc(width * height * 4), stride = width * 4;
  for (let y = 0; y < height; y++) {
    const filter = compressed[y * (stride + 1)];
    assert.ok(filter <= 4);
    for (let x = 0; x < stride; x++) {
      const index = y * stride + x;
      const left = x >= 4 ? pixels[index - 4] : 0;
      const up = y ? pixels[index - stride] : 0;
      const corner = y && x >= 4 ? pixels[index - stride - 4] : 0;
      const p = left + up - corner;
      const distances = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = distances[0] <= distances[1] && distances[0] <= distances[2] ? left : distances[1] <= distances[2] ? up : corner;
      const predictor = [0, left, up, Math.floor((left + up) / 2), paeth][filter];
      pixels[index] = (compressed[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
  }
  return { file, pixels, width, height };
}
