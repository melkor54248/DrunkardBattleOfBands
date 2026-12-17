import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENAS, areaRoles } from '../src/config.js';
import { SPRITE_DATA } from '../src/sprite-data.js';
import { VILLAIN_DATA } from '../src/villain-data.js';
import { ArenaSpriteBank, VILLAIN_CAST, VILLAIN_NAMES, villainIdsForGenre, villainSpriteId } from '../src/sprites.js';

function controlledRivals() {
  const images = [];
  const bank = new ArenaSpriteBank(() => {
    const image = {
      onload: null, onerror: null, url: '',
      set src(value) {
        this.url = value;
        if (value) {
          const data = Object.values(VILLAIN_DATA).find((entry) => entry.url === value);
          this.naturalWidth = data.cell * data.columns; this.naturalHeight = data.cell * data.rows;
        }
      },
      get src() { return this.url; },
    };
    images.push(image);
    return image;
  });
  const finish = (start = 0) => { for (const image of images.slice(start)) image.onload?.(); };
  return { bank, images, finish };
}

test('every faction has seven distinct mechanical/visual roles, mapping all28 original villains and only needed subarea casts', () => {
  assert.deepEqual(Object.keys(VILLAIN_CAST), ARENAS.map((arena) => arena.genre));
  const seen = new Set();
  for (const arena of ARENAS) {
    const ids = Object.keys(VILLAIN_CAST[arena.genre]).map((kind) => villainSpriteId({ kind, genre: arena.genre }));
    assert.equal(new Set(ids).size, 7);
    for (const id of ids) {
      assert.ok(!seen.has(id)); assert.ok(VILLAIN_DATA[id] && VILLAIN_NAMES[id]); seen.add(id);
    }
    for (let area = 0; area < 3; area++) {
      assert.deepEqual(villainIdsForGenre(arena.genre, area), areaRoles(arena.genre, area).map((kind) => villainSpriteId({ kind, genre: arena.genre })));
    }
  }
  assert.equal(seen.size, 28);
  assert.deepEqual([...seen].sort(), Object.keys(VILLAIN_DATA).sort());
  assert.deepEqual([...seen].sort(), Object.keys(VILLAIN_NAMES).sort());
  assert.throws(() => villainIdsForGenre('__proto__'), /Unknown villain genre/);
  assert.throws(() => villainIdsForGenre('DISCO', 3), RangeError);
});

test('subarea loading waits for the full cast and deduplicates the same genre/area request', async () => {
  const { bank, images, finish } = controlledRivals();
  const ids = villainIdsForGenre('DISCO', 0);
  const loading = bank.load('DISCO', 0);
  assert.equal(bank.load('DISCO', 0), loading);
  assert.equal(images.length, ids.length);
  images[0].onload();
  assert.equal(bank.state, 'loading');
  assert.throws(() => bank.get(ids[0]), /not ready/);
  finish(1);
  await loading;
  assert.equal(bank.area, 0);
  assert.equal(bank.current.images.size, ids.length);
  await bank.load('DISCO', 0);
  assert.equal(images.length, ids.length);
});

test('interior-door and venue swaps are atomic, release old images and can replay into area zero', async () => {
  const { bank, images, finish } = controlledRivals();
  for (const [genre, area] of [['DISCO', 0], ['DISCO', 1], ['GREEK POP', 2], ['DISCO', 0]]) {
    const start = images.length;
    const previous = bank.current;
    const loading = bank.load(genre, area);
    assert.equal(bank.current, previous);
    finish(start);
    await loading;
    assert.equal(bank.genre, genre); assert.equal(bank.area, area);
    assert.equal(bank.current.images.size, villainIdsForGenre(genre, area).length);
    if (previous) assert.equal(previous.images.size, 0);
  }
  assert.ok(images.slice(0, -4).every((image) => image.src === ''));
});

test('superseded subarea loads abort and cannot activate a stale room even inside the same venue', async () => {
  const { bank, images, finish } = controlledRivals();
  const obsolete = bank.load('DISCO', 0);
  const rejected = assert.rejects(obsolete, /cancelled/);
  const firstCount = images.length;
  const next = bank.load('DISCO', 1);
  assert.ok(images.slice(0, firstCount).every((image) => image.src === '' && image.onload === null));
  finish(firstCount);
  await Promise.all([next, rejected]);
  assert.equal(bank.area, 1);
});

test('failed subarea art retains its previous complete bank and retries cleanly, including return to the ready old area', async () => {
  const { bank, images, finish } = controlledRivals();
  const first = bank.load('DISCO', 0); finish(); await first;
  const start = images.length;
  const failure = bank.load('DISCO', 1);
  const rejected = assert.rejects(failure, /Cannot load/);
  images[start].onerror();
  await rejected;
  assert.equal(bank.state, 'error');
  assert.equal(bank.area, 0);
  assert.ok(images.slice(start).every((image) => image.src === ''));
  await bank.load('DISCO', 0);
  assert.equal(bank.state, 'ready');
  const retryStart = images.length;
  const retry = bank.load('DISCO', 1); finish(retryStart); await retry;
  assert.equal(bank.area, 1);
});

test('bad dimensions fail explicitly and menu cancellation releases pending images', async () => {
  const { bank, images } = controlledRivals();
  const first = bank.load('EDM', 1);
  const rejected = assert.rejects(first, /dimensions/);
  images[0].naturalHeight = 1; images[0].onload(); await rejected;
  const next = bank.load('EDM', 2);
  const cancelled = assert.rejects(next, /cancelled/);
  bank.cancel(); await cancelled;
  assert.equal(bank.pending, null); assert.equal(bank.state, 'idle');
});

test('heroes and any old/new subarea overlap stay below64MiB decoded with guests absent', () => {
  const bytes = (data) => data.cell * data.columns * data.cell * data.rows * 4;
  const heroes = Object.values(SPRITE_DATA).reduce((sum, data) => sum + bytes(data), 0);
  const rooms = ARENAS.flatMap((venue) => venue.areas.map((_, area) => villainIdsForGenre(venue.genre, area)));
  for (const current of rooms) for (const next of rooms) {
    const ids = new Set([...current, ...next]);
    const total = [...ids].reduce((sum, id) => sum + bytes(VILLAIN_DATA[id]), heroes);
    assert.ok(total <= 64 * 1024 * 1024, `${total} live bytes`);
  }
});
